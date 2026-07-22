import {
  Suspense,
} from "react";

interface Props {
  children: React.ReactNode;
}

export default function RouteLoader({
  children,
}: Props) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-muted-foreground">
          Loading...
        </div>
      }
    >
      {children}
    </Suspense>
  );
}