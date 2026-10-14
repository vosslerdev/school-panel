import { Skeleton } from "@/components/ui/skeleton";

export default function LoginLoading() {
  return (
    <div className="grid min-h-screen place-items-center bg-white p-6">
      <div className="w-full max-w-[22rem]">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );
}
