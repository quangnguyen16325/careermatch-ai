import { describe, expect, it, vi } from "vitest";
import { AuthApiError, register } from "./authApi";
const input = {
  fullName: " Synthetic Student ",
  email: " Person@Example.com ",
  password: "SyntheticTestPass123!",
  role: "STUDENT" as const,
};
describe("registration boundary", () => {
  it("normalizes public input without creating a login session", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ status: "PENDING_VERIFICATION" }), {
          status: 201,
        }),
      );
    await register(input, fetcher);
    const [, init] = fetcher.mock.calls[0];
    expect(JSON.parse(init.body)).toEqual({
      ...input,
      fullName: "Synthetic Student",
      email: "person@example.com",
    });
    expect(init.credentials).toBeUndefined();
  });
  it("rejects an Admin role and invalid names without contacting the API", async () => {
    const fetcher = vi.fn();
    await expect(
      register({ ...input, role: "ADMIN" as "STUDENT" }, fetcher),
    ).rejects.toBeInstanceOf(AuthApiError);
    await expect(
      register({ ...input, fullName: " " }, fetcher),
    ).rejects.toBeInstanceOf(AuthApiError);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("keeps a duplicate email failure actionable and never retries registration", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ code: "EMAIL_ALREADY_EXISTS" }), {
          status: 409,
        }),
      );
    await expect(register(input, fetcher)).rejects.toMatchObject({
      code: "EMAIL_ALREADY_EXISTS",
      status: 409,
    });
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
