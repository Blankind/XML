export function Logo() {
  return (
    <div className="flex items-center gap-2" aria-label="ERPConnect Homepage">
      <svg
        width="28"
        height="28"
        viewBox="0 0 100 100"
        xmlns="http://www.w3.org/2000/svg"
        className="text-primary"
        fill="currentColor"
      >
        <path d="M50,5 A45,45 0 1,1 5,50 L5,95 L95,95 L95,5 Z M50,15 A35,35 0 1,0 85,50 A35,35 0 0,0 50,15 Z" />
        <path
          d="M30,30 L70,30 L70,70 L30,70 Z"
          className="text-accent"
          fill="currentColor"
        />
      </svg>
      <span className="text-xl font-bold tracking-tight text-foreground">
        ERPConnect
      </span>
    </div>
  );
}
