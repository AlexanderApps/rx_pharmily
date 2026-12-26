import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { confirm, useConfirmStore } from "@/shared/hooks/use-confirm";
import { toast, useToastStore } from "@/shared/hooks/use-toast";
import { AppError } from "@/lib/app-error";
import { ErrorView } from "./state-view";
import { Toasts } from "./toast";

jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

describe("short messages", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useToastStore.setState({ current: null });
  });
  afterEach(() => jest.useRealTimers());

  it("leave after 5 seconds", async () => {
    await render(<Toasts />);
    await act(async () => toast.success("Quote sent"));
    expect(screen.getByText("Quote sent")).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(5000));
    expect(screen.queryByText("Quote sent")).toBeNull();
  });

  it("stay when something failed, until it is dealt with", async () => {
    const retry = jest.fn();
    await render(<Toasts />);
    await act(async () => toast.error("Quote not sent", { label: "Try again", onPress: retry }));
    await act(async () => jest.advanceTimersByTime(60000));
    await fireEvent.press(screen.getByText("Try again"));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Quote not sent")).toBeNull();
  });

  it("give a new one its full 5 seconds", async () => {
    await render(<Toasts />);
    await act(async () => toast.success("First"));
    await act(async () => jest.advanceTimersByTime(4000));
    await act(async () => toast.success("Second"));
    await act(async () => jest.advanceTimersByTime(4000));
    expect(screen.getByText("Second")).toBeTruthy();
  });
});

describe("questions", () => {
  it("give the answer to whoever asked", async () => {
    const answer = confirm({ title: "Delete this donation?" });
    useConfirmStore.getState().answer(true);
    await expect(answer).resolves.toBe(true);
  });

  it("count as no when another one takes their place", async () => {
    const first = confirm({ title: "First?" });
    const second = confirm({ title: "Second?" });
    await expect(first).resolves.toBe(false);
    useConfirmStore.getState().answer(true);
    await expect(second).resolves.toBe(true);
  });
});

describe("a failed load", () => {
  it.each([
    ["offline", true],
    ["other", true],
    ["not-allowed", false],
    ["not-found", false],
  ] as const)("%s offers to try again: %s", async (kind, canRetry) => {
    await render(<ErrorView error={new AppError(kind, "")} onRetry={() => {}} />);
    expect(!!screen.queryByText("Try again")).toBe(canRetry);
  });
});
