import { useLayoutEffect, useRef } from "react";

// Textarea that grows with its content.
export default function Auto({ value, onChange, className = "", ...rest }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  return <textarea ref={ref} rows={1} value={value} onChange={onChange} className={`pl-input pl-auto ${className}`} {...rest} />;
}