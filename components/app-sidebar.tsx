"use client";

import * as React from "react";

import { AppBrand } from "@/components/app-brand";
import { NavMain } from "@/components/nav-main";
import { NavProjects } from "@/components/nav-projects";
import { NavUser } from "@/components/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { getSidebarNav } from "@/lib/auth/nav";
import type { AppRole } from "@/lib/auth/roles";

export function AppSidebar({
  role,
  user,
  recentProjects,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  role: AppRole;
  user: { name: string; email: string };
  recentProjects: { id: string; name: string }[];
}) {
  const nav = getSidebarNav(role);

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <AppBrand role={role} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={nav.items} groupLabel={nav.groupLabel} />
        {nav.showRecentProjects ? (
          <NavProjects
            projects={recentProjects}
            projectHref={nav.projectHref}
            recentLabel={nav.recentLabel}
          />
        ) : null}
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={{ ...user, avatar: "" }} role={role} />
      </SidebarFooter>
    </Sidebar>
  );
}
