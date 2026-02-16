import { useState, useEffect } from "preact/hooks";

declare const google: {
  script: {
    run: {
      withSuccessHandler: (fn: (data: unknown) => void) => {
        withFailureHandler: (fn: (err: Error) => void) => {
          getFormConfig: () => void;
          setLimit: (itemId: number, choiceValue: string, limit: number) => void;
          removeLimit: (itemId: number, choiceValue: string) => void;
        };
      };
    };
  };
};

const isLocalDev = typeof google === "undefined";

interface FormItem {
  id: number;
  title: string;
  type: string;
  choices: string[];
}

interface ChoiceLimitData {
  itemId: number;
  choiceValue: string;
  limit: number;
  current: number;
}

interface FormConfig {
  formId: string;
  items: FormItem[];
  limits: { formId: string; limits: ChoiceLimitData[] };
  remaining: Array<{ itemId: number; choiceValue: string; remaining: number }>;
}

const mockConfig: FormConfig = {
  formId: "mock-form-1",
  items: [
    {
      id: 1,
      title: "Choose your workshop",
      type: "MULTIPLE_CHOICE",
      choices: ["React Workshop", "Vue Workshop", "Svelte Workshop"],
    },
    {
      id: 2,
      title: "Lunch preference",
      type: "LIST",
      choices: ["Vegetarian", "Non-vegetarian", "Vegan"],
    },
  ],
  limits: {
    formId: "mock-form-1",
    limits: [
      { itemId: 1, choiceValue: "React Workshop", limit: 20, current: 15 },
      { itemId: 1, choiceValue: "Vue Workshop", limit: 15, current: 15 },
    ],
  },
  remaining: [
    { itemId: 1, choiceValue: "React Workshop", remaining: 5 },
    { itemId: 1, choiceValue: "Vue Workshop", remaining: 0 },
  ],
};

export function App() {
  const [config, setConfig] = useState<FormConfig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isLocalDev) {
      setTimeout(() => {
        setConfig(mockConfig);
        setLoading(false);
      }, 300);
    } else {
      google.script.run
        .withSuccessHandler((data) => {
          setConfig(data as FormConfig);
          setLoading(false);
        })
        .withFailureHandler((err) => {
          console.error(err);
          setLoading(false);
        })
        .getFormConfig();
    }
  }, []);

  if (loading) {
    return (
      <div style={{ padding: "24px", textAlign: "center", color: "#666" }}>
        Loading...
      </div>
    );
  }

  if (!config) {
    return (
      <div style={{ padding: "24px", color: "#d32f2f" }}>
        Failed to load form config.
      </div>
    );
  }

  return (
    <div>
      <h2
        style={{
          fontSize: "15px",
          fontWeight: 600,
          marginBottom: "16px",
          letterSpacing: "-0.01em",
        }}
      >
        Choice Limiter
      </h2>
      {config.items.map((item) => (
        <div key={item.id} style={{ marginBottom: "20px" }}>
          <h3
            style={{
              fontSize: "12px",
              fontWeight: 500,
              marginBottom: "8px",
              color: "#666",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            {item.title}
          </h3>
          {item.choices.map((choice) => {
            const limit = config.limits.limits.find(
              (l) => l.itemId === item.id && l.choiceValue === choice,
            );
            const spot = config.remaining.find(
              (r) => r.itemId === item.id && r.choiceValue === choice,
            );
            const isFull = spot !== undefined && spot.remaining === 0;

            return (
              <div
                key={choice}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  marginBottom: "4px",
                  padding: "8px 10px",
                  background: isFull ? "#fef2f2" : "#f8f8f8",
                  borderRadius: "6px",
                  border: `1px solid ${isFull ? "#fecaca" : "transparent"}`,
                }}
              >
                <span
                  style={{
                    flex: 1,
                    fontSize: "13px",
                    color: isFull ? "#991b1b" : "#1a1a1a",
                  }}
                >
                  {choice}
                </span>
                {limit ? (
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 500,
                      fontVariantNumeric: "tabular-nums",
                      color: isFull ? "#dc2626" : "#666",
                    }}
                  >
                    {spot ? spot.remaining : "?"}/{limit.limit}
                  </span>
                ) : (
                  <span style={{ fontSize: "11px", color: "#aaa" }}>
                    No limit
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ))}
      {isLocalDev && (
        <div
          style={{
            marginTop: "24px",
            padding: "8px 12px",
            background: "#fffbeb",
            borderRadius: "6px",
            fontSize: "11px",
            color: "#92400e",
          }}
        >
          Local dev mode -- using mock data
        </div>
      )}
    </div>
  );
}
