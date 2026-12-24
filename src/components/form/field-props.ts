type FormField<Value> = {
  name: string;
  state: {
    value: Value;
    meta: { errors: ({ message: string } | undefined)[] };
  };
  handleChange: (value: Value) => void;
};

/** Connects a TextField, PasswordField or DateField to its field of TanStack Form. */
export function fieldProps<Value>(field: FormField<Value>) {
  return {
    name: field.name,
    value: field.state.value,
    onChange: field.handleChange,
    error: field.state.meta.errors[0]?.message,
  };
}
