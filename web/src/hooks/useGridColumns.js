import { useLayoutEffect, useState } from "react";

// How many columns the CSS grid behind `ref` has right now. The cards use it to pick photos.
// A layout effect measures before the browser paints, so the first photos are already right.
export function useGridColumns(ref) {
  const [columns, setColumns] = useState(1);

  useLayoutEffect(() => {
    const measure = () => setColumns(getComputedStyle(ref.current).gridTemplateColumns.split(" ").length);
    measure();

    let timer;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(measure, 200); // wait until the window stops changing size
    };
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, [ref]);

  return columns;
}
