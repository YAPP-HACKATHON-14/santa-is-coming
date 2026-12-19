import Image from "next/image";
import Link from "next/link";

export function WelcomeView() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-wemo-gradient-soft px-6 py-12 text-center">
      <Image
        src="/wemo_logo.svg"
        loading="eager"
        width={192}
        height={192}
        alt=""
        className="size-40 sm:size-48"
      />
      <h1 className="mt-6 text-4xl font-black tracking-tight sm:text-5xl">위모</h1>
      <p className="mt-4 text-base text-balance break-keep text-wemo-muted sm:text-lg">
        올겨울, 이웃과 함께 누군가의 산타가 되어 보세요.
      </p>
      <Link
        href="/onboarding"
        className="mt-12 w-full max-w-xs rounded-xl bg-wemo-gradient-action px-6 py-4 font-bold text-wemo-on-primary"
      >
        카카오로 시작하기
      </Link>
      <p className="mt-3 text-sm text-wemo-muted">체험용으로 카카오 인증 없이 시작해요.</p>
      <Link href="/pods" className="mt-3 py-3 text-sm font-semibold text-wemo-primary underline underline-offset-4">
        봉사팟 먼저 둘러보기
      </Link>
    </main>
  );
}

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
          <button onClick={onRetry} className="mt-4 rounded-xl bg-wemo-primary px-6 py-3 font-bold text-wemo-on-primary">
            다시 시도
          </button>
        </>
      ) : (
        <p className="mt-6 text-wemo-muted" role="status">내 동네를 불러오고 있어요.</p>
      )}
    </main>
  );
}
