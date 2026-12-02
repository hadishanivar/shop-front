"use client";

import { useParams } from "next/navigation";

function Page() {
  const { id } = useParams();
  // get user data based on Id =>
  console.log(id);
  return <div>page</div>;
}
export default Page;
