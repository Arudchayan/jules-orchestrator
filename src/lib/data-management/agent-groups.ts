import { useAppStore } from "../store";
import type { AgentGroup } from "../store";
import { downloadJson } from "./download-json";
import { BACKUP_VERSION, type AgentGroupExportData } from "./types";

export function exportAgentGroup(group: AgentGroup) {
    const exportData: AgentGroupExportData = {
        version: BACKUP_VERSION,
        type: "agentGroup",
        timestamp: new Date().toISOString(),
        data: group,
    };

    const filename = `jules-agent-group-${group.name.toLowerCase().replace(/\s+/g, "-")}.json`;
    downloadJson(exportData, filename);
}

export function importAgentGroup(data: AgentGroupExportData) {
    const store = useAppStore.getState();
    const groupData = data.data;

    // Check if group already exists
    const existingIndex = store.agentGroups.findIndex((g) => g.id === groupData.id);

    if (existingIndex >= 0) {
        store.updateAgentGroup(groupData.id, groupData);
    } else {
        store.addAgentGroup(groupData);
    }
}

export function duplicateAgentGroup(group: AgentGroup) {
    const store = useAppStore.getState();

    const newGroup: AgentGroup = {
        ...group,
        id: crypto.randomUUID(),
        name: `${group.name} (Copy)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };

    store.addAgentGroup(newGroup);
    return newGroup.id;
}
