import Image from "next/image";

export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#083e33] px-6 py-12 text-center text-[#fff9e9]">
      <Image
        src="/wemo_logo.svg"
        loading="eager"
        width={192}
        height={192}
        alt=""
        className="size-40 sm:size-48"
      />
      <h1 className="mt-6 text-4xl font-black tracking-tight sm:text-5xl">
        산타가 간다
      </h1>
      <p className="mt-4 text-base text-balance break-keep text-emerald-100 sm:text-lg">
        올겨울, 이웃과 함께 누군가의 산타가 되어 보세요.
      </p>
    </main>
  );
}
