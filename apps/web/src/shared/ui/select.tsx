import { forwardRef, type SelectHTMLAttributes } from "react";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, ...props }, ref) {
    const classes = ["select", className].filter(Boolean).join(" ");
    return <select className={classes} ref={ref} {...props} />;
  },
);
