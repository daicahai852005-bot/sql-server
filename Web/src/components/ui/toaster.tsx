"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="top-center"
      theme="light"
      className="toaster"
      toastOptions={{
        classNames: {
          toast: "!border-border !bg-card !font-sans !text-foreground",
          description: "!text-muted-foreground",
        },
      }}
      {...props}
    />
  );
}

export { toast } from "sonner";
