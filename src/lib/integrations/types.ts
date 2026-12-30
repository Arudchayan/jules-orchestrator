// Notification payload
export interface NotificationPayload {
  type: "info" | "success" | "warning" | "error";
  title: string;
  message: string;
  channels: ("slack" | "discord" | "teams")[];
  data?: {
    sessionId?: string;
    prUrl?: string;
    deploymentUrl?: string;
    actionUrl?: string;
    buttons?: Array<{
      text: string;
      url: string;
      style?: "primary" | "danger";
    }>;
  };
}
