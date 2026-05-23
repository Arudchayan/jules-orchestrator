"use client";

import { Button } from "@/components/ui/button";
import { ArrowLeft } from "@/components/icons";

type Props = {
    onBack: () => void;
};

export function WorkflowNotFound({ onBack }: Props) {
    return (
        <div className="flex h-screen items-center justify-center">
            <div className="text-center">
                <h2 className="text-xl font-semibold mb-2">Workflow Not Found</h2>
                <Button onClick={onBack}>
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Back to Workflows
                </Button>
            </div>
        </div>
    );
}
