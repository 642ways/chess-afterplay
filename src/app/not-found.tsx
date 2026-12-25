import type { Metadata } from "next";
import Link from "next/link";
import { Topbar } from "@/components/Topbar";

export const metadata: Metadata = { title: "Afterplay: page not found" };

/** For any address that doesn't exist. */
export default function NotFound() {
  return (
    <div className="app">
      <Topbar />
      <main className="main">
        <div className="import">
          <h1 className="import-title">This page doesn&apos;t exist</h1>
          <p className="import-sub">The link may be old or mistyped.</p>
          <div className="actions">
            <Link href="/" className="btn btn-primary">
              Go to the home page
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
