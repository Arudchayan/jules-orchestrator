export * from "./button"
export * from "./card"
export * from "./input"
export * from "./badge"
export * from "./dialog"
export * from "./spinner"
export * from "./table"
export * from "./textarea"
export * from "./separator"
export * from "./tooltip"
export * from "./sheet"
export * from "./skeleton"
export * from "./label"
export * from "./dropdown-menu"
export * from "./collapsible"
export * from "./avatar"

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./dialog"
import { SessionStatus } from "@/components/session-status"

export { SessionStatus }

export function Modal({
    isOpen,
    onClose,
    title,
    children,
}: {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
}) {
    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription className="sr-only">Modal Description</DialogDescription>
                </DialogHeader>
                <div>{children}</div>
            </DialogContent>
        </Dialog>
    )
}
