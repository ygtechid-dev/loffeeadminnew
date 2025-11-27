
// 1. src/components/common/ScrollToTop.tsx - Fixed Version
import { useEffect } from "react";
import { useLocation } from "react-router-dom"; // Changed from "react-router-dom" to "react-router-dom"

export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "smooth",
    });
  }, [pathname]);

  return null;
}