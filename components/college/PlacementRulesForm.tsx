"use client";

import { useActionState } from "react";
import {
  savePlacementRules,
  type RulesActionState,
} from "@/app/college/settings/placement-rules/actions";

const initialState: RulesActionState = { ok: false, message: "" };

export interface RulesValues {
  minimum_cgpa: number;
  maximum_backlogs: number;
  maximum_active_offers: number;
  allow_internships: boolean;
  allow_dream_offer: boolean;
  allow_super_dream_offer: boolean;
}

export default function PlacementRulesForm({ values }: { values: RulesValues }) {
  const [state, formAction, pending] = useActionState(
    savePlacementRules,
    initialState
  );

  return (
    <form
      action={formAction}
      className="rounded-xl border border-slate-800 bg-slate-900 p-6"
    >
      <div className="grid gap-6 md:grid-cols-3">
        <Field
          label="Minimum CGPA"
          name="minimum_cgpa"
          type="number"
          step="0.1"
          min="0"
          max="10"
          defaultValue={values.minimum_cgpa}
        />
        <Field
          label="Maximum Active Backlogs"
          name="maximum_backlogs"
          type="number"
          min="0"
          defaultValue={values.maximum_backlogs}
        />
        <Field
          label="Maximum Offers A Student Can Accept"
          name="maximum_active_offers"
          type="number"
          min="1"
          defaultValue={values.maximum_active_offers}
        />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Toggle
          label="Allow internships"
          name="allow_internships"
          defaultChecked={values.allow_internships}
        />
        <Toggle
          label="Allow dream company applications"
          name="allow_dream_offer"
          defaultChecked={values.allow_dream_offer}
        />
        <Toggle
          label="Allow super-dream applications"
          name="allow_super_dream_offer"
          defaultChecked={values.allow_super_dream_offer}
        />
      </div>

      <div className="mt-8 flex items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save Rules"}
        </button>

        {state.message && (
          <span
            className={`text-sm ${
              state.ok ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  type,
  step,
  min,
  max,
  defaultValue,
}: {
  label: string;
  name: string;
  type: string;
  step?: string;
  min?: string;
  max?: string;
  defaultValue: number;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm text-slate-300">{label}</label>
      <input
        type={type}
        name={name}
        step={step}
        min={min}
        max={max}
        defaultValue={defaultValue}
        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-white"
      />
    </div>
  );
}

function Toggle({
  label,
  name,
  defaultChecked,
}: {
  label: string;
  name: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm text-slate-300">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="h-4 w-4 accent-blue-600"
      />
      {label}
    </label>
  );
}
