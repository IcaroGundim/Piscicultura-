function ChartSkeleton({ className = 'h-[280px]' }: { className?: string }) {
  return <div className={`rounded-2xl bg-slate-100 animate-pulse ${className}`} />;
}

export default function FinanceiroLoading() {
  return (
    <div className="mx-auto max-w-[1600px] px-4 py-7 lg:px-10 space-y-5">
      <ChartSkeleton className="h-11" />
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
      <ChartSkeleton className="h-[400px]" />
      <ChartSkeleton className="h-40" />
    </div>
  );
}
