import { Routes, Route } from "react-router-dom";
import DevIndex from "./DevIndex";
import CheckoutStoryPreview from "./CheckoutStoryPreview";
import CheckoutEndPreview from "./CheckoutEndPreview";
import CheckoutPersonPreview from "./CheckoutPersonPreview";
import VoteTimePreview from "./VoteTimePreview";

// 확정 전의 화면 프리뷰는 여기에 라우트를 더하고, 확정하면 실제 화면에 반영한 뒤 지운다 (design-preview).
export default function DevRoutes() {
  return (
    <Routes>
      <Route path="/" element={<DevIndex />} />
      <Route path="/checkout-story" element={<CheckoutStoryPreview />} />
      <Route path="/checkout-end" element={<CheckoutEndPreview />} />
      <Route path="/checkout-person" element={<CheckoutPersonPreview />} />
      <Route path="/vote-time" element={<VoteTimePreview />} />
    </Routes>
  );
}
