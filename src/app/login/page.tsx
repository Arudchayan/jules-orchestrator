"use client";

import { signIn } from "next-auth/react";
import { Bot, User } from "lucide-react";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
    Button,
} from "@/components/ui";

export default function LoginPage() {
    return (
        <div className="flex min-h-[80vh] items-center justify-center animate-fade-in">
            <Card className="w-full max-w-md border-indigo-500/20">
                <CardHeader className="text-center space-y-4 pb-2">
                    <div className="mx-auto h-16 w-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
                        <Bot className="h-8 w-8 text-white" />
                    </div>
                    <div>
                        <CardTitle className="text-2xl font-bold">Welcome Back</CardTitle>
                        <CardDescription className="text-base mt-2">
                            Sign in to access your Jules Orchestrator dashboard
                        </CardDescription>
                    </div>
                </CardHeader>
                <CardContent className="space-y-4 pt-6">
                    <Button
                        onClick={() => signIn("google", { callbackUrl: "/" })}
                        className="w-full h-12 text-base"
                        size="lg"
                    >
                        <User className="mr-2 h-5 w-5" />
                        Sign in with Google
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
