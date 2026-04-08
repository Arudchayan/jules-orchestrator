"use client";

import { Filter } from "lucide-react";

import { ActivityOriginatorFilter } from "@/components/activity-originator-filter";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ActivityOriginator } from "@/lib/activity";

import { AUDIT_DATE_RANGE_OPTIONS } from "../audit-constants";

const selectClass =
  "h-10 rounded-md border bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

export type AuditFilterCardProps = {
  search: string;
  onSearchChange: (value: string) => void;
  typeFilter: string;
  onTypeFilterChange: (value: string) => void;
  actionFilter: string;
  onActionFilterChange: (value: string) => void;
  entityFilter: string;
  onEntityFilterChange: (value: string) => void;
  dateRange: string;
  onDateRangeChange: (value: string) => void;
  typeOptions: string[];
  actionOptions: string[];
  entityOptions: string[];
  originatorFilters: ActivityOriginator[];
  onOriginatorFiltersChange: (value: ActivityOriginator[]) => void;
};

export function AuditFilterCard({
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  actionFilter,
  onActionFilterChange,
  entityFilter,
  onEntityFilterChange,
  dateRange,
  onDateRangeChange,
  typeOptions,
  actionOptions,
  entityOptions,
  originatorFilters,
  onOriginatorFiltersChange,
}: AuditFilterCardProps) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Filter className="h-4 w-4" />
          Filters
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-2 xl:grid-cols-6">
          <Input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search by actor, entity, or metadata"
            className="xl:col-span-2"
          />
          <select
            value={typeFilter}
            onChange={(event) => onTypeFilterChange(event.target.value)}
            className={selectClass}
          >
            {typeOptions.map((option) => (
              <option key={option} value={option}>
                {option === "all" ? "All types" : option}
              </option>
            ))}
          </select>
          <select
            value={actionFilter}
            onChange={(event) => onActionFilterChange(event.target.value)}
            className={selectClass}
          >
            {actionOptions.map((option) => (
              <option key={option} value={option}>
                {option === "all" ? "All actions" : option}
              </option>
            ))}
          </select>
          <select
            value={entityFilter}
            onChange={(event) => onEntityFilterChange(event.target.value)}
            className={selectClass}
          >
            {entityOptions.map((option) => (
              <option key={option} value={option}>
                {option === "all" ? "All entities" : option}
              </option>
            ))}
          </select>
          <select
            value={dateRange}
            onChange={(event) => onDateRangeChange(event.target.value)}
            className={selectClass}
          >
            {AUDIT_DATE_RANGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="xl:col-span-2">
            <ActivityOriginatorFilter
              selectedOriginators={originatorFilters}
              onChange={onOriginatorFiltersChange}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
