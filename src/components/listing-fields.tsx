import { ARRANGEMENTS, CATEGORIES, CURRENCIES, EMPLOYMENT_TYPES, label } from "@/lib/rules";
import type { InternshipInput } from "@/lib/validation";
import { Field } from "./form";

const pairs = (values: readonly string[]) => values.map((v) => [v, label(v)] as const);

export function ListingFields({ listing: l }: { listing?: Partial<InternshipInput> }) {
  return (
    <>
      <Field label="Title" name="title" defaultValue={l?.title} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" name="category" options={CATEGORIES} defaultValue={l?.category} required />
        <Field
          label="Location"
          name="location"
          defaultValue={l?.location}
          hint="City and country, or “Remote”."
          required
        />
        <Field
          label="Work arrangement"
          name="arrangement"
          options={pairs(ARRANGEMENTS)}
          defaultValue={l?.arrangement}
          required
        />
        <Field
          label="Schedule"
          name="employmentType"
          options={pairs(EMPLOYMENT_TYPES)}
          defaultValue={l?.employmentType}
          required
        />
        <Field
          label="Duration in weeks"
          name="durationWeeks"
          type="number"
          min={1}
          max={104}
          defaultValue={l?.durationWeeks ?? 12}
          required
        />
        <Field label="Openings" name="openings" type="number" min={1} defaultValue={l?.openings} />
        <Field
          label="Monthly pay"
          name="monthlyPay"
          type="number"
          min={0}
          defaultValue={l?.monthlyPay}
          hint="0 means unpaid. Empty means not stated."
        />
        <Field label="Currency" name="currency" options={CURRENCIES} defaultValue={l?.currency ?? "USD"} required />
        <Field label="Expected start date" name="startDate" type="date" defaultValue={l?.startDate} />
        <Field
          label="Application deadline"
          name="deadline"
          type="date"
          defaultValue={l?.deadline}
          hint="Required to publish."
        />
      </div>
      <Field
        label="Description"
        name="description"
        rows={6}
        defaultValue={l?.description}
        hint="At least 50 characters to publish."
      />
      <Field label="Responsibilities" name="responsibilities" rows={4} defaultValue={l?.responsibilities} />
      <Field label="Qualifications" name="qualifications" rows={4} defaultValue={l?.qualifications} />
      <Field label="Application instructions" name="instructions" rows={2} defaultValue={l?.instructions} />
      <Field label="Skills" name="skills" defaultValue={l?.skills?.join(", ")} hint="Separate with commas." />
      <Field
        label="Screening questions"
        name="questions"
        rows={3}
        defaultValue={l?.questions?.join("\n")}
        hint="One per line, up to 5."
      />
    </>
  );
}
