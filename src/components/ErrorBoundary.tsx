import { Component, type ReactNode } from "react";
import EmptyState from "./paper/EmptyState";
import PaperButton from "./paper/PaperButton";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="grid min-h-dvh place-items-center bg-paper-bg px-4">
          <div className="w-full max-w-md">
            <EmptyState
              kind="error"
              title="문제가 생겼어요"
              description={this.state.error?.message}
              action={
                <PaperButton
                  onClick={() =>
                    this.setState({ hasError: false, error: null })
                  }
                >
                  다시 시도
                </PaperButton>
              }
            />
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
