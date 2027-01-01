import { Link } from "@tanstack/react-router";

/** What a visitor is told, on its own page or over the years, before they sign in. */
export function MembersOnlyWords({ title }: { title?: string }) {
  return (
    <div className="cm-members-only">
      {title && <h1>{title}</h1>}
      <p>
        The Medicine and Surgery Committee library is for members. Sign in with your account to
        browse years, subjects, files and videos.
      </p>
      <div>
        <Link to="/login" className="fp-btn">
          Log in
        </Link>
        <Link to="/register" className="cm-btn">
          Create account
        </Link>
      </div>
    </div>
  );
}
