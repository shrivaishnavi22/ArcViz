import { NextRequest } from "next/server";
import { db } from "@/db";
import { aiConversations, aiMessages, aiActionPlans } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { ok, fail } from "@/lib/api-helpers";
import { localPlan, geminiPlan, validatePlan } from "@/lib/ai";
import type { DesignState } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { projectId, message, design } = body as { projectId: string; message: string; design: DesignState };
    if (!projectId || !message?.trim()) return fail("projectId and message required", 400);
    if (!design) return fail("Current design context required", 400);

    let conv: { id: string } | undefined;
    const existing = await db.select().from(aiConversations).where(eq(aiConversations.projectId, projectId)).orderBy(desc(aiConversations.createdAt));
    if (existing[0]) conv = existing[0];
    else {
      const [c] = await db.insert(aiConversations).values({ projectId, title: message.slice(0, 60) }).returning();
      conv = c;
    }

    await db.insert(aiMessages).values({ conversationId: conv.id, role: "user", content: message, status: "done" });

    // Try Gemini first, fall back to local planner — same validation gate
    const gemini = await geminiPlan(message, design);
    const plan = gemini ?? localPlan(message, design);
    const validation = validatePlan(plan);

    if (plan.needsClarification && (!validation.success || validation.data.actions.length === 0)) {
      await db.insert(aiMessages).values({
        conversationId: conv.id,
        role: "assistant",
        content: plan.needsClarification,
        status: "clarification",
      });
      return ok({ status: "clarification", question: plan.needsClarification, conversationId: conv.id });
    }

    if (!validation.success) {
      const q = "I couldn't build a safe action plan from that. Try e.g. 'Change the living room walls to warm white' or 'Add a modern sofa in the living room'.";
      await db.insert(aiMessages).values({ conversationId: conv.id, role: "assistant", content: q, status: "clarification" });
      return ok({ status: "clarification", question: q, conversationId: conv.id });
    }

    const [assistantMsg] = await db.insert(aiMessages).values({
      conversationId: conv.id,
      role: "assistant",
      content: validation.data.summary,
      actionPlan: validation.data as never,
      status: "proposed",
    }).returning();

    await db.insert(aiActionPlans).values({
      projectId,
      messageId: assistantMsg.id,
      actions: validation.data.actions as never,
      status: "proposed",
    });

    return ok({
      status: "proposed",
      conversationId: conv.id,
      messageId: assistantMsg.id,
      plan: validation.data,
      provider: gemini ? "gemini" : "local-planner",
    });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "AI failed", 500);
  }
}

export async function GET(req: NextRequest) {
  try {
    const projectId = req.nextUrl.searchParams.get("projectId");
    if (!projectId) return fail("projectId required", 400);
    const convs = await db.select().from(aiConversations).where(eq(aiConversations.projectId, projectId)).orderBy(desc(aiConversations.createdAt));
    if (!convs[0]) return ok({ conversation: null, messages: [] });
    const msgs = await db.select().from(aiMessages).where(eq(aiMessages.conversationId, convs[0].id)).orderBy(aiMessages.createdAt);
    return ok({ conversation: convs[0], messages: msgs });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}
