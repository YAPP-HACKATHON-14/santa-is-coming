import Image from "next/image";
import { Button } from "@/components/Button";

type HomeViewProps = {
  error: string | null;
  onRetry: () => void;
};

export function HomeView({ error, onRetry }: HomeViewProps) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-10 text-center break-keep">
      <Image src="/wemo_logo.svg" width={96} height={96} alt="위모" />
      {error ? (
        <>
          <p className="mt-6" role="alert">{error}</p>
          <Button onClick={onRetry} className="mt-4">
            다시 시도
          </Button>
        </>
      ) : (
        <p className="mt-6 text-wemo-muted" role="status">내 동네를 불러오고 있어요.</p>
      )}
    </main>
  );
}
