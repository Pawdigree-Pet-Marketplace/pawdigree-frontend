import { Plus, X } from "lucide-react";

import {
  DEFAULT_WINDOW,
  WEEKDAY_LABELS,
  type AvailabilityWindow,
} from "../../../utils/weeklyHours";
import "./WeeklyHoursEditor.css";

interface WeeklyHoursEditorProps {
  value: AvailabilityWindow[];
  onChange: (value: AvailabilityWindow[]) => void;
  error?: string;
}

// Most opening windows one day can have (for example morning and afternoon).
const MAX_WINDOWS_PER_DAY = 3;

/**
 * Lets a vendor switch days on, set opening hours, and add a second window
 * for breaks. The list is flat so it can be sent to the API as it is.
 */
export default function WeeklyHoursEditor({
  value,
  onChange,
  error,
}: WeeklyHoursEditorProps) {
  function toggleDay(weekday: number, on: boolean) {
    if (on) {
      onChange([...value, { weekday, ...DEFAULT_WINDOW }]);
    } else {
      onChange(value.filter((window) => window.weekday !== weekday));
    }
  }

  function update(index: number, patch: Partial<AvailabilityWindow>) {
    onChange(
      value.map((window, i) =>
        i === index ? { ...window, ...patch } : window,
      ),
    );
  }

  function remove(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  function addWindow(weekday: number) {
    const last = [...value]
      .filter((window) => window.weekday === weekday)
      .sort((a, b) => a.end_time.localeCompare(b.end_time))
      .pop();

    // Start a new window after the previous one ends.
    const start = last && last.end_time < "20:00" ? last.end_time : "14:00";
    const end = start < "17:00" ? "17:00" : "21:00";

    onChange([...value, { weekday, start_time: start, end_time: end }]);
  }

  function useWeekdayPreset() {
    const weekends = value.filter((window) => window.weekday >= 5);
    const weekdays = [0, 1, 2, 3, 4].map((weekday) => ({
      weekday,
      ...DEFAULT_WINDOW,
    }));

    onChange([...weekdays, ...weekends]);
  }

  return (
    <fieldset
      className="weekly-editor"
      aria-describedby={error ? "weekly-editor-error" : undefined}
    >
      <legend>
        Opening hours <span aria-hidden="true"></span>
      </legend>

      <p className="weekly-editor-help">
        Choose the days customers can book and the hours you are open. Add a
        second period if you close for a break.
      </p>

      <button
        type="button"
        className="weekly-editor-preset"
        onClick={useWeekdayPreset}
      >
        Use Monday to Friday, 9:00 AM – 5:00 PM
      </button>

      <ul className="weekly-editor-days">
        {WEEKDAY_LABELS.map((label, weekday) => {
          const rows = value
            .map((window, index) => ({ window, index }))
            .filter((row) => row.window.weekday === weekday);
          const on = rows.length > 0;

          return (
            <li key={label} className={on ? "is-on" : ""}>
              <label className="weekly-editor-toggle">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={(event) => toggleDay(weekday, event.target.checked)}
                />
                <span>{label}</span>
              </label>

              {on ? (
                <div className="weekly-editor-windows">
                  {rows.map(({ window, index }) => (
                    <div key={index} className="weekly-editor-window">
                      <input
                        type="time"
                        aria-label={`${label} opens`}
                        value={window.start_time}
                        onChange={(event) =>
                          update(index, { start_time: event.target.value })
                        }
                      />
                      <span aria-hidden="true">to</span>
                      <input
                        type="time"
                        aria-label={`${label} closes`}
                        value={window.end_time}
                        onChange={(event) =>
                          update(index, { end_time: event.target.value })
                        }
                      />

                      {rows.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove this ${label} period`}
                          onClick={() => remove(index)}
                        >
                          <X size={15} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}

                  {rows.length < MAX_WINDOWS_PER_DAY && (
                    <button
                      type="button"
                      className="weekly-editor-add"
                      onClick={() => addWindow(weekday)}
                    >
                      <Plus size={14} aria-hidden="true" /> Add another period
                    </button>
                  )}
                </div>
              ) : (
                <span className="weekly-editor-closed">Closed</span>
              )}
            </li>
          );
        })}
      </ul>

      {error && (
        <p
          id="weekly-editor-error"
          className="weekly-editor-error"
          role="alert"
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}
