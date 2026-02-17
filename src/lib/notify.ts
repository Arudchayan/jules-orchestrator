import { toast } from "sonner";

type ToastOptions = {
  description?: string;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
};

function normalize(_message: string, options?: ToastOptions) {
  return {
    description: options?.description,
    duration: options?.duration,
    action: options?.action,
  };
}

export const notify = {
  success(message: string, options?: ToastOptions) {
    return toast.success(message, normalize(message, options));
  },
  info(message: string, options?: ToastOptions) {
    return toast.info(message, normalize(message, options));
  },
  warning(message: string, options?: ToastOptions) {
    return toast.warning(message, normalize(message, options));
  },
  error(message: string, options?: ToastOptions) {
    return toast.error(message, normalize(message, options));
  },
  message(message: string, options?: ToastOptions) {
    return toast.message(message, normalize(message, options));
  },
};

