import { useState, type FormEvent } from 'react';

import type { ShoeDesignRecord } from '@rayfin-app/shared';
import {
  COLOR_COMBINATIONS,
  DETAIL_OPTIONS,
  MAIN_COLOR_OPTIONS,
  STYLE_OPTIONS,
  type SurveyAnswers,
  type SurveyRecord,
} from '@/lib/voting';

const EMPTY_ANSWERS: SurveyAnswers = {
  main_color: '',
  color_combo: '',
  shoe_style: '',
  data_influence: 0,
  detail_patterns: false,
  detail_ai: false,
  detail_bridge: false,
  detail_community: false,
  detail_message: false,
  favorite_shoe: '',
};

const INFLUENCE_OPTIONS = [
  { value: 1, label: 'Subtle', detail: 'Small data-inspired details' },
  { value: 2, label: 'Clear', detail: 'Clearly data-inspired' },
  {
    value: 3,
    label: 'Bold',
    detail: 'Full data mode: colors, data, AI and everything (no logos)',
  },
] as const;

function savedAnswers(survey: SurveyRecord): SurveyAnswers {
  const read = (value: boolean | 'true' | 'false') =>
    value === true || value === 'true';
  return {
    main_color: survey.main_color,
    color_combo: survey.color_combo,
    shoe_style: survey.shoe_style,
    data_influence: survey.data_influence,
    detail_patterns: read(survey.detail_patterns),
    detail_ai: read(survey.detail_ai),
    detail_bridge: read(survey.detail_bridge),
    detail_community: read(survey.detail_community),
    detail_message: read(survey.detail_message),
    favorite_shoe: survey.favorite_shoe,
  };
}

function ChoiceGroup({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="space-y-200">
      <legend className="text-400 font-semibold">{legend}</legend>
      <div className="grid gap-200 sm:grid-cols-2">
        {options.map((option) => (
          <label key={option} className="cursor-pointer">
            <input
              className="peer sr-only"
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              required
            />
            <span className="flex min-h-11 items-center rounded-lg border border-border bg-background px-300 py-200 text-300 transition hover:border-primary peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:font-semibold peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
              {option}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function DesignQuestionnaire({
  survey,
  designs,
  pending,
  error,
  saved,
  onSave,
}: {
  survey: SurveyRecord | null;
  designs: ShoeDesignRecord[];
  pending: boolean;
  error: string | null;
  saved: boolean;
  onSave: (answers: SurveyAnswers) => Promise<void>;
}) {
  const [draftAnswers, setDraftAnswers] = useState<SurveyAnswers | null>(null);
  const answers = draftAnswers ?? (survey ? savedAnswers(survey) : EMPTY_ANSWERS);
  const selectedDetails = DETAIL_OPTIONS.filter(({ field }) => answers[field]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDetails.length) return;
    void onSave({ ...answers, favorite_shoe: answers.favorite_shoe.trim() });
  }

  return (
    <form onSubmit={submit} className="space-y-700">
      <div className="grid gap-700 lg:grid-cols-2">
        <ChoiceGroup
          legend="1. What should be the main color?"
          name="main-color"
          options={MAIN_COLOR_OPTIONS}
          value={answers.main_color}
          onChange={(main_color) => setDraftAnswers({ ...answers, main_color })}
        />
        <ChoiceGroup
          legend="2. Which color combination would look best?"
          name="color-combination"
          options={COLOR_COMBINATIONS}
          value={answers.color_combo}
          onChange={(color_combo) => setDraftAnswers({ ...answers, color_combo })}
        />
        <ChoiceGroup
          legend="3. What overall style should the winning shoe have?"
          name="shoe-style"
          options={STYLE_OPTIONS}
          value={answers.shoe_style}
          onChange={(shoe_style) => setDraftAnswers({ ...answers, shoe_style })}
        />

        <fieldset className="space-y-200">
          <legend className="text-400 font-semibold">
            4. How much Fabric-inspired design should you see?
          </legend>
          <div className="grid gap-200">
            {INFLUENCE_OPTIONS.map((option) => (
              <label key={option.value} className="cursor-pointer">
                <input
                  className="peer sr-only"
                  type="radio"
                  name="data-influence"
                  value={option.value}
                  checked={answers.data_influence === option.value}
                  onChange={() =>
                    setDraftAnswers({
                      ...answers,
                      data_influence: option.value,
                    })
                  }
                  required
                />
                <span className="flex items-center justify-between gap-300 rounded-lg border border-border bg-background px-300 py-200 transition hover:border-primary peer-checked:border-primary peer-checked:bg-primary/10 peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                  <span className="text-300 font-semibold">{option.label}</span>
                  <span className="text-200 text-muted-foreground">
                    {option.detail}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <fieldset className="space-y-200">
        <legend className="text-400 font-semibold">
          5. Which detail would make the shoe truly special?
        </legend>
        <p className="text-300 text-muted-foreground">Choose at least one.</p>
        <div className="grid gap-200 sm:grid-cols-2 lg:grid-cols-3">
          {DETAIL_OPTIONS.map(({ field, label }) => (
            <label key={field} className="cursor-pointer">
              <input
                className="peer sr-only"
                type="checkbox"
                checked={answers[field]}
                onChange={(event) =>
                  setDraftAnswers({
                    ...answers,
                    [field]: event.target.checked,
                  })
                }
              />
              <span className="flex min-h-11 items-center gap-200 rounded-lg border border-border bg-background px-300 py-200 text-300 transition hover:border-primary peer-checked:border-primary peer-checked:bg-primary/10 peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                <span
                  aria-hidden="true"
                  className={`grid size-5 shrink-0 place-items-center rounded border text-200 ${
                    answers[field]
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input text-primary'
                  }`}
                >
                  {answers[field] ? '✓' : ''}
                </span>
                {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-200">
        <label htmlFor="favorite-shoe" className="text-400 font-semibold">
          6. Which shoe is your favorite?
        </label>
        <p className="text-300 text-muted-foreground">
          Enter its gallery name or number.
        </p>
        <input
          id="favorite-shoe"
          list="shoe-design-names"
          value={answers.favorite_shoe}
          onChange={(event) =>
            setDraftAnswers({
              ...answers,
              favorite_shoe: event.target.value,
            })
          }
          maxLength={99}
          required
          className="h-11 rounded-lg border border-input bg-background px-300 text-300 outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="For example, Sunset Data Runner"
        />
        <datalist id="shoe-design-names">
          {designs.map((design) => (
            <option key={design.id} value={design.name} />
          ))}
        </datalist>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg bg-destructive/10 p-300 text-300 text-destructive">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="rounded-lg bg-primary/10 p-300 text-300 text-primary">
          Your responses are saved. You can update them any time.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-300">
        <button
          type="submit"
          disabled={pending || !selectedDetails.length}
          className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-600 text-300 font-semibold text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? 'Saving…' : survey ? 'Update my responses' : 'Save my responses'}
        </button>
        <span className="text-200 text-muted-foreground">
          One response per participant; you can edit it later.
        </span>
      </div>
    </form>
  );
}
