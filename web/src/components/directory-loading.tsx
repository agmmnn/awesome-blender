export function DirectoryLoading() {
    return (
        <div
            role="status"
            aria-label="Loading resources"
            className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8"
        >
            <div className="wireframe-skeleton rounded-xl p-4 sm:p-6">
                <div className="flex items-center justify-between gap-4">
                    <div className="wire-box h-8 w-40" />
                    <div className="wire-box h-8 w-24" />
                </div>
                <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: 9 }, (_, index) => (
                        <div
                            key={index}
                            className="wireframe-card flex flex-col gap-3 p-4"
                        >
                            <div className="flex items-center gap-3">
                                <div className="wire-box size-11 rounded-lg" />
                                <div className="flex-1 space-y-2">
                                    <div className="wire-box h-2 w-16" />
                                    <div className="wire-box h-4 w-2/3" />
                                </div>
                            </div>
                            {index % 3 === 1 && (
                                <div className="wire-box aspect-[16/9] w-full" />
                            )}
                            <div className="wire-box h-3 w-full" />
                            <div className="wire-box h-3 w-4/5" />
                            <div className="mt-1 flex gap-2">
                                <div className="wire-box h-2.5 w-10" />
                                <div className="wire-box h-2.5 w-14" />
                                <div className="wire-box h-2.5 w-20" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
