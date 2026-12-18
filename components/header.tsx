"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { navigation } from "@/content/profile";
import { projectLinks } from "@/content/project-groups";
import { ThemeToggle } from "./theme-toggle";
import { Icon } from "./icon";
import { Brand } from "./brand";

export function Header() {
  const pathname = usePathname();
  return <SiteHeader key={pathname} pathname={pathname} />;
}

function ProjectsMenu({
  pathname,
  mobile = false,
  onNavigate,
}: {
  pathname: string;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const group = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = mobile ? "mobile-project-links" : "desktop-project-links";

  useEffect(() => {
    if (!expanded) return;
    function dismiss(event: PointerEvent) {
      if (!group.current?.contains(event.target as Node)) setExpanded(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [expanded]);

  return (
    <div
      ref={group}
      className="projects-menu"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setExpanded(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded) {
          event.stopPropagation();
          setExpanded(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="projects-trigger"
        aria-controls={id}
        aria-expanded={expanded}
        data-active={
          pathname === "/projects" || pathname.startsWith("/projects/")
        }
        onClick={() => setExpanded(!expanded)}
      >
        Projects <Icon name="chevron" width={15} height={15} />
      </button>
      <div className="projects-menu-links" id={id} hidden={!expanded}>
        {projectLinks.map(({ name, href }) => (
          <Link
            href={href}
            key={href}
            aria-current={pathname === href ? "page" : undefined}
            onClick={() => {
              setExpanded(false);
              onNavigate?.();
            }}
          >
            {name} Projects <Icon name="arrow" width={15} height={15} />
          </Link>
        ))}
      </div>
    </div>
  );
}

function SiteHeader({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <header
      className="site-header"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <div className="container header-inner">
        <Link className="brand" href="/" onClick={() => setOpen(false)}>
          <Brand />
          <span className="sr-only"> — home</span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <ProjectsMenu pathname={pathname} />
          {navigation.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <ThemeToggle />
          <Link className="button button-small header-cta" href="/work-with-me">
            Work with me <Icon name="external" />
          </Link>
          <button
            ref={menuButton}
            className="icon-button menu-button"
            type="button"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            onClick={() => setOpen(!open)}
          >
            <Icon name={open ? "close" : "menu"} />
          </button>
        </div>
      </div>
      {open && (
        <nav
          id="mobile-navigation"
          className="mobile-nav container"
          aria-label="Mobile navigation"
        >
          <ProjectsMenu
            mobile
            pathname={pathname}
            onNavigate={() => setOpen(false)}
          />
          {navigation.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setOpen(false)}
            >
              {item.label}
              <Icon name="arrow" />
            </Link>
          ))}
          <Link href="/work-with-me" onClick={() => setOpen(false)}>
            Work with me
            <Icon name="external" />
          </Link>
        </nav>
      )}
    </header>
  );
}
