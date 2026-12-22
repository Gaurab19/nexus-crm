import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geist = Geist({ variable: "--font-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Nexus CRM", template: "%s · Nexus CRM" },
  description: "Contacts, companies and deals for small sales teams.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // next-themes sets the class before React starts, so the two can differ here.
    <html suppressHydrationWarning lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="nexus-theme" disableTransitionOnChange>
          {children}
          {/* On phones, stay above the navigation bar. */}
          <Toaster mobileOffset={{ bottom: 84 }} />
        </ThemeProvider>
      </body>
    </html>
  );
}
