import { Providers } from "@/components/providers"
import { Toaster } from "sonner"
import { EnvInit } from "@/components/env-init"
import { env } from "@/env"
import Script from "next/script"

const themeBootScript = `(function(){try{var k='jules-orchestrator-store';var r=localStorage.getItem(k);if(!r)return;var p=JSON.parse(r);var s=p.state||p;var t=s.theme;var e=document.documentElement;e.classList.remove('dark','light','system');if(t==='system'||!t){var d=window.matchMedia('(prefers-color-scheme: dark)').matches;e.classList.add('system',d?'dark':'light');}else{e.classList.add(t);}}catch(x){}})();`

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Script id="theme-prehydration-auth" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      <EnvInit julesApi={env.JULES_API_KEY} />
      <Providers>
        {children}
        <Toaster theme="system" position="bottom-center" richColors />
      </Providers>
    </>
  )
}
