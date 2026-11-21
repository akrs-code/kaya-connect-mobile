jest.mock("@/global.css", () => ({}));
jest.mock("lucide-react-native", () => {
  const React = require("react");
  const { View } = require("react-native");
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        const MockIcon = (props: Record<string, unknown>) =>
          React.createElement(View, { testID: `lucide-${String(prop)}`, ...props });
        MockIcon.displayName = String(prop);
        return MockIcon;
      },
    },
  );
});

import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import {
  Button,
  Chip,
  FilterPills,
  InlineBanner,
  Input,
  SegmentedTabs,
  SelectionRow,
  Textarea,
} from "@/components/ui";
import { TouchTarget, Typography } from "@/constants/theme";

describe("UI design system mobile-first primitives", () => {
  it("enforces 16px input typography to prevent iOS focus zoom", async () => {
    await render(
      <>
        <Input label="Email" placeholder="student@msumain.edu.ph" />
        <Textarea label="Notes" placeholder="Describe task" />
      </>,
    );

    const inputStyle = StyleSheet.flatten(
      screen.getByPlaceholderText("student@msumain.edu.ph").props.style,
    );
    const textareaStyle = StyleSheet.flatten(
      screen.getByPlaceholderText("Describe task").props.style,
    );

    expect(inputStyle.fontSize).toBeGreaterThanOrEqual(Typography.input.fontSize);
    expect(textareaStyle.fontSize).toBeGreaterThanOrEqual(Typography.input.fontSize);
  });

  it("enforces minimum 44px touch targets across interactive controls", async () => {
    const onPress = jest.fn();
    await render(
      <>
        <Button title="Small action" size="sm" onPress={onPress} />
        <Input label="Password" placeholder="Secret" isPassword />
        <Chip label="Tutoring" variant="tag" onRemove={onPress} />
        <FilterPills
          accessibilityLabel="Categories"
          pills={[
            { label: "All", value: "all" },
            { label: "Paid", value: "paid" },
          ]}
          value="all"
          onChange={onPress}
        />
        <SegmentedTabs
          accessibilityLabel="Ranges"
          tabs={[
            { label: "7d", value: "7d" },
            { label: "30d", value: "30d" },
          ]}
          value="7d"
          onChange={onPress}
        />
        <SelectionRow
          mode="checkbox"
          title="Flexible hours"
          selected={false}
          onPress={onPress}
        />
      </>,
    );

    const btnStyle = StyleSheet.flatten(
      screen.getByRole("button", { name: "Small action" }).props.style,
    );
    expect(btnStyle.minHeight).toBeGreaterThanOrEqual(TouchTarget.minSize);

    const toggleStyle = StyleSheet.flatten(
      screen.getByLabelText("Show password").props.style,
    );
    expect(toggleStyle.minHeight).toBeGreaterThanOrEqual(TouchTarget.minSize);
    expect(toggleStyle.minWidth).toBeGreaterThanOrEqual(TouchTarget.minSize);

    const removeStyle = StyleSheet.flatten(
      screen.getByLabelText("Remove Tutoring").props.style,
    );
    expect(removeStyle.minHeight).toBeGreaterThanOrEqual(TouchTarget.minSize);
    expect(removeStyle.minWidth).toBeGreaterThanOrEqual(TouchTarget.minSize);

    for (const tab of screen.getAllByRole("tab")) {
      const tabStyle = StyleSheet.flatten(tab.props.style);
      expect(tabStyle.minHeight).toBeGreaterThanOrEqual(TouchTarget.minSize);
    }

    const checkboxStyle = StyleSheet.flatten(
      screen.getByRole("checkbox").props.style,
    );
    expect(checkboxStyle.minHeight).toBeGreaterThanOrEqual(TouchTarget.minSize);
  });

  it("fires InlineBanner action callbacks with accessible targets", async () => {
    const onRetry = jest.fn();
    await render(
      <InlineBanner
        tone="error"
        message="Network unavailable"
        actionLabel="Retry"
        onAction={onRetry}
      />,
    );

    expect(screen.getByText("Network unavailable")).toBeTruthy();
    const retryBtn = screen.getByRole("button", { name: "Retry" });
    const retryStyle = StyleSheet.flatten(retryBtn.props.style);
    expect(retryStyle.minHeight).toBeGreaterThanOrEqual(TouchTarget.minSize);
    await fireEvent.press(retryBtn);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
