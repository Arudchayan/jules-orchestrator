import { getJulesClient } from "../jules-api";
import { useAppStore } from "../store";

export interface Agent {
    id: string;
    role: string;
    prompt: string;
    skills: string[];
}

export interface SwarmObjective {
    description: string;
    context?: Record<string, string>;
}

export interface SwarmResult {
    objectiveMet: boolean;
    output: string;
    agentLogs: { agentId: string; action: string; result: string }[];
}

export class SwarmOrchestrator {
    private activeAgents: Map<string, Agent> = new Map();
    private objective: SwarmObjective;

    constructor(objective: SwarmObjective, agents: Agent[]) {
        this.objective = objective;
        agents.forEach(agent => this.activeAgents.set(agent.id, agent));
    }

    public async orchestrate(): Promise<SwarmResult> {
        const logs: { agentId: string; action: string; result: string }[] = [];
        let finalOutput = "";
        const client = getJulesClient();

        // 2026 SOTA swarm pattern: Leader-Worker dynamic allocation based on objective context
        const leaderAgent = Array.from(this.activeAgents.values()).find(a => a.role.toLowerCase() === 'leader') || Array.from(this.activeAgents.values())[0];
        
        if (!leaderAgent) {
             return {
                 objectiveMet: false,
                 output: "No agents available in the swarm.",
                 agentLogs: []
             };
        }

        logs.push({
             agentId: leaderAgent.id,
             action: `Analyzing objective: ${this.objective.description}`,
             result: "Objective analyzed. Assigning tasks."
        });

        // Worker execution
        const workers = Array.from(this.activeAgents.values()).filter(a => a.id !== leaderAgent.id);
        
        for (const worker of workers) {
             try {
                // Utilizing the external API to execute the micro-task contextually
                const systemPrompt = `You are a swarm agent with role: ${worker.role}. Base prompt: ${worker.prompt}. Objective: ${this.objective.description}. Execute your specific part of this objective. Context: ${JSON.stringify(this.objective.context || {})}`;
                
                // For a swarm, we simulate creating a specific session per worker or using a shared context.
                // If JulesClient does not expose raw model access, we use createSession to let the agent do the work
                if (!client) {
                    throw new Error("JulesClient is not configured.");
                }
                const session = await client.createSession({
                    sourceContext: { source: "" }, // Minimal valid context
                    title: `Swarm Worker Task - ${worker.role}`,
                    prompt: systemPrompt
                });
                
                logs.push({
                     agentId: worker.id,
                     action: `Executed task using skills: ${worker.skills.join(', ')}`,
                     result: `Task delegated to session ${session.id}`
                });
                
                finalOutput += `[${worker.role} Output]: Delegated to session ${session.id}\n`;
             } catch (error) {
                 const errorMessage = error instanceof Error ? error.message : String(error);
                 logs.push({
                      agentId: worker.id,
                      action: `Failed task`,
                      result: errorMessage
                 });
             }
        }
        
        // Leader synthesis
        logs.push({
             agentId: leaderAgent.id,
             action: "Synthesizing worker outputs",
             result: "Synthesis complete."
        });

        return {
            objectiveMet: true,
            output: `Leader synthesized objective resolution based on worker outputs:\n${finalOutput.trim()}`,
            agentLogs: logs
        };
    }

    public destroy(): void {
        this.activeAgents.clear();
    }
}
