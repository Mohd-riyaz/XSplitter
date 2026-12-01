'use client';

import { useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { pushBackHandler } from '@/lib/capacitor';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * iOS bottom sheet: slides up from the bottom edge with a grabber handle.
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  // Android hardware back closes the open sheet first
  useEffect(() => {
    if (!open) return;
    return pushBackHandler(() => {
      onOpenChange(false);
      return true;
    });
  }, [open, onOpenChange]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/40 backdrop-blur-sm data-[state=open]:animate-[overlay-show_.25s_ease-out_both] data-[state=closed]:animate-[overlay-hide_.2s_ease-in_both]" />
        <Dialog.Content
          className={cn(
            'glass-strong fixed bottom-0 left-1/2 z-[100] flex max-h-[92dvh] w-full max-w-lg -translate-x-1/2 flex-col rounded-t-[2rem] p-0 shadow-ios-lg outline-none',
            'data-[state=open]:animate-[sheet-show_.38s_cubic-bezier(0.32,0.72,0,1)_both] data-[state=closed]:animate-[sheet-hide_.25s_ease-in_both]',
            className
          )}
        >
          {/* grabber */}
          <div className="flex justify-center pt-2.5 pb-1">
            <div className="h-1.5 w-10 rounded-full bg-foreground/20" />
          </div>

          {(title || description) && (
            <div className="relative px-6 pt-2 pb-4 text-center">
              {title && (
                <Dialog.Title className="text-xl font-bold tracking-tight">
                  {title}
                </Dialog.Title>
              )}
              {description && (
                <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                  {description}
                </Dialog.Description>
              )}
              <Dialog.Close
                aria-label="Close"
                className="absolute top-3 right-4 flex h-7 w-7 items-center justify-center rounded-full bg-foreground/8 text-foreground/60 transition-colors hover:bg-foreground/12 active:scale-90"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>
          )}

          <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-8 safe-bottom">
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
