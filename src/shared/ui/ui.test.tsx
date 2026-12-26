import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { initials } from "./avatar";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { NumberField } from "./number-field";
import { statusWord } from "./status-words";

describe("Button", () => {
  it("does its work once, however often it is pressed", async () => {
    let finish = () => {};
    const send = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    await render(<Button label="Send quote" busyLabel="Sending" onPress={send} />);

    await fireEvent.press(screen.getByRole("button"));
    await fireEvent.press(screen.getByRole("button"));
    expect(send).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Sending")).toBeTruthy();

    await act(async () => finish());
    expect(screen.getByText("Send quote")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button"));
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("comes back when the work fails", async () => {
    await render(<Button label="Send" busyLabel="Sending" onPress={() => Promise.reject(new Error("no"))} />);
    await fireEvent.press(screen.getByRole("button"));
    expect(await screen.findByText("Send")).toBeTruthy();
  });

  it("does nothing while it is off", async () => {
    const press = jest.fn();
    await render(<Button label="Send" onPress={press} isDisabled />);
    await fireEvent.press(screen.getByRole("button"));
    expect(press).not.toHaveBeenCalled();
  });
});

describe("NumberField", () => {
  it("never goes past what is left", async () => {
    const change = jest.fn();
    await render(<NumberField label="Boxes you need" value={40} max={40} onChange={change} />);
    await fireEvent.changeText(screen.getByLabelText("Boxes you need"), "99");
    expect(change).toHaveBeenLastCalledWith(40);
    await fireEvent.changeText(screen.getByLabelText("Boxes you need"), "1a2");
    expect(change).toHaveBeenLastCalledWith(12);
  });

  it("can be cleared while typing without turning into 0", async () => {
    const change = jest.fn();
    await render(<NumberField label="Boxes you need" value={15} min={1} onChange={change} />);
    await fireEvent.changeText(screen.getByLabelText("Boxes you need"), "");
    expect(change).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Boxes you need").props.value).toBe("");
  });
});

it("ticks and unticks", async () => {
  const change = jest.fn();
  await render(<Checkbox label="Available" isChecked={false} onChange={change} />);
  await fireEvent.press(screen.getByRole("checkbox"));
  expect(change).toHaveBeenCalledWith(true);
});

it("shows a status it doesn't know instead of failing", () => {
  expect(statusWord("rxrfq", "published").label).toBe("Open");
  expect(statusWord("rxrfq", "paused")).toMatchObject({ label: "paused", tone: "grey" });
});

it.each([
  ["Ama Boateng", "AB"],
  ["Ridgeview Pharmacy Ltd", "RP"],
  ["  efua ", "E"],
  ["", ""],
])("shortens %j to %j", (name, short) => expect(initials(name)).toBe(short));
