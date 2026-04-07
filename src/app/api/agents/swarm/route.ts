import { NextResponse } from "next/server";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { SwarmOrchestrator } from "@/lib/agents/swarm";
import { withErrorHandler } from "@/lib/api-error-handler";

const POST_HANDLER = async (req: Request) => {
    try {
        const rateLimitResult = await checkRateLimit("api_swarm", RATE_LIMITS.api);
        if (!rateLimitResult.success) {
            return new NextResponse("Too Many Requests", { status: 429 });
        }

        const body: { agents?: Array<{ id: string; role: string; prompt: string; skills: string[] }>; objective?: string; context?: Record<string, string> } = await req.json();
        const { agents, objective, context } = body;

        if (!agents || !objective) {
            return NextResponse.json(
                { error: "agents and objective are required" },
                { status: 400 }
            );
        }

        const orchestrator = new SwarmOrchestrator(
            { description: objective, context },
            agents
        );

        const result = await orchestrator.orchestrate();
        
        orchestrator.destroy();

        return NextResponse.json(result);

    } catch (error) {
        console.error("Swarm API Error:", error);
        throw error;
    }
};

export const POST = withErrorHandler(POST_HANDLER);
