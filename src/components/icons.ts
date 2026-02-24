"use client";

/**
 * Centralized icon exports for consistent usage across the application.
 * Using lucide-react for tree-shakeable, consistent icons.
 * 
 * Benefits:
 * - Single source of truth for commonly used icons
 * - Easier to swap icon library if needed
 * - Better IDE autocomplete
 */

// Navigation & Layout
export {
    LayoutDashboard,
    LayoutGrid,
    Menu,
    X,
    ChevronDown,
    ChevronUp,
    ChevronLeft,
    ChevronRight,
    ArrowLeft,
    ArrowRight,
    ExternalLink,
} from "lucide-react";

// Actions
export {
    Play,
    Pause,
    Edit,
    Trash2,
    Plus,
    Save,
    Search,
    RefreshCw,
    Copy,
    Download,
    Upload,
    Settings,
    Settings2,
    Send,
    Undo,
    Redo,
    RotateCcw,
} from "lucide-react";

// Status & Feedback
export {
    Check,
    CheckCircle,
    CheckCircle2,
    XCircle,
    AlertCircle,
    AlertTriangle,
    Info,
    Clock,
    History,
} from "lucide-react";

// Content Types
export {
    GitBranch,
    GitPullRequest,
    FolderGit2,
    Layers,
    Calendar,
    Activity,
    BarChart3,
    Plug,
    Brain,
    Wrench,
    Code,
    Terminal,
    FileText,
    Database,
    Network,
} from "lucide-react";

// Metrics & Charts  
export {
    TrendingUp,
    TrendingDown,
    Zap,
    DollarSign,
    Webhook,
    LineChart,
} from "lucide-react";

// Communication
export {
    Bell,
    MessageSquare,
    User,
    Users,
    Bot,
    Mic,
    MicOff,
} from "lucide-react";

// AI & Tech
export {
    Cpu,
    Sparkles,
    Key,
    Lock,
    Unlock,
    Shield,
    Bug,
    Image as ImageIcon,
} from "lucide-react";

// Theme
export {
    Moon,
    Sun,
    Monitor,
} from "lucide-react";

// Integrations (proper icons for integration types)
export {
    Triangle,  // Vercel
    Hash,      // Slack
    Gamepad2,  // Discord
    Train,     // Railway
    Globe,     // Render
    ClipboardList, // Linear
} from "lucide-react";
