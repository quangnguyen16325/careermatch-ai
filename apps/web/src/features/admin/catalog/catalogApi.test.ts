import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogRequestError, catalogApi } from "./catalogApi";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("catalogApi", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("refreshes the session and searches skills with the backend query contract", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ accessToken: "token", tokenType: "Bearer" }),
      )
      .mockResolvedValueOnce(jsonResponse({role:"ADMIN"}))
      .mockResolvedValueOnce(
        jsonResponse([{ id: "id-1", name: "TypeScript" }]),
      );
    vi.stubGlobal("fetch", fetchMock);
    await expect(catalogApi.listSkills(" Type Script ")).resolves.toEqual([
      { id: "id-1", name: "TypeScript" },
    ]);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringMatching(/\/auth\/refresh$/),
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      expect.stringMatching(/\/skills\?search=Type%20Script&limit=100$/),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer token" }),
      }),
    );
  });

  it("loads categories directly, including linked-job counts", async () => {
    const response = [
      {
        id: "category-1",
        name: "Engineering",
        description: null,
        _count: { jobs: 4 },
      },
    ];
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ accessToken: "token", tokenType: "Bearer" }),
      )
      .mockResolvedValueOnce(jsonResponse({role:"ADMIN"}))
      .mockResolvedValueOnce(jsonResponse(response));
    vi.stubGlobal("fetch", fetchMock);
    await expect(catalogApi.listCategories()).resolves.toEqual(response);
    expect(fetchMock.mock.calls[2][0]).toMatch(/\/categories$/);
  });

  it("uses only implemented skill creation and category CRUD routes", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ accessToken: "token", tokenType: "Bearer" }),
      )
      .mockResolvedValueOnce(jsonResponse({role:"ADMIN"}))
      .mockResolvedValueOnce(jsonResponse({ id: "skill-1", name: "Rust" }, 201))
      .mockResolvedValueOnce(
        jsonResponse({ accessToken: "token", tokenType: "Bearer" }),
      )
      .mockResolvedValueOnce(jsonResponse({role:"ADMIN"}))
      .mockResolvedValueOnce(
        jsonResponse({ id: "cat-1", name: "AI", description: null }, 201),
      )
      .mockResolvedValueOnce(
        jsonResponse({ accessToken: "token", tokenType: "Bearer" }),
      )
      .mockResolvedValueOnce(jsonResponse({role:"ADMIN"}))
      .mockResolvedValueOnce(
        jsonResponse({ id: "cat-1", name: "AI/ML", description: null }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ accessToken: "token", tokenType: "Bearer" }),
      )
      .mockResolvedValueOnce(jsonResponse({role:"ADMIN"}))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          message: "Category deleted successfully",
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    await catalogApi.createSkill({ name: "Rust" });
    await catalogApi.createCategory({ name: "AI" });
    await catalogApi.updateCategory("cat-1", { name: "AI/ML" });
    await catalogApi.deleteCategory("cat-1");
    expect(fetchMock.mock.calls[2][0]).toMatch(/\/admin\/skills$/);
    expect(fetchMock.mock.calls[5][0]).toMatch(/\/admin\/categories$/);
    expect(fetchMock.mock.calls[8][0]).toMatch(/\/admin\/categories\/cat-1$/);
    expect(fetchMock.mock.calls[11][0]).toMatch(/\/admin\/categories\/cat-1$/);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/admin\/skills$/),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "Rust" }),
      }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/admin\/categories\/cat-1$/),
      expect.objectContaining({ method: "PATCH" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/admin\/categories\/cat-1$/),
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("maps duplicate names to safe actionable errors", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ accessToken: "token", tokenType: "Bearer" }),
      )
      .mockResolvedValueOnce(jsonResponse({role:"ADMIN"}))
      .mockResolvedValueOnce(
        jsonResponse(
          { code: "SKILL_NAME_EXISTS", message: "internal detail" },
          409,
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      catalogApi.createSkill({ name: "React" }),
    ).rejects.toMatchObject({
      status: 409,
      code: "SKILL_NAME_EXISTS",
      message: "A skill with this name already exists.",
    } satisfies Partial<CatalogRequestError>);
  });

  it.each([
    [
      400,
      "CATEGORY_IN_USE",
      "This category is assigned to existing jobs and cannot be deleted.",
    ],
    [
      404,
      "CATEGORY_NOT_FOUND",
      "This category no longer exists. Refresh the list and try again.",
    ],
    [409, "CATEGORY_NAME_EXISTS", "A category with this name already exists."],
  ])("maps category error %s/%s", async (status, code, message) => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ accessToken: "token", tokenType: "Bearer" }),
      )
      .mockResolvedValueOnce(jsonResponse({role:"ADMIN"}))
      .mockResolvedValueOnce(
        jsonResponse({ code, message: "internal error detail" }, status),
      );
    vi.stubGlobal("fetch", fetchMock);
    await expect(catalogApi.deleteCategory("cat-1")).rejects.toMatchObject({
      status,
      code,
      message,
    } satisfies Partial<CatalogRequestError>);
  });

  it.each([
    [401, "Your session has expired. Sign in again to continue."],
    [403, "You do not have permission to manage catalog items."],
    [500, "The catalog service is unavailable. Try again later."],
  ])(
    "returns a safe user-facing message for HTTP %s",
    async (status, message) => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse({ accessToken: "token", tokenType: "Bearer" }),
        )
      .mockResolvedValueOnce(jsonResponse({role:"ADMIN"}))
        .mockResolvedValueOnce(
          jsonResponse({ message: "database password leaked?" }, status),
        );
      vi.stubGlobal("fetch", fetchMock);
      await expect(catalogApi.listCategories()).rejects.toMatchObject({
        status,
        message,
      });
    },
  );

  it("reports network failure without exposing low-level details", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ accessToken: "token", tokenType: "Bearer" }),
      )
      .mockResolvedValueOnce(jsonResponse({role:"ADMIN"}))
      .mockRejectedValueOnce(new Error("socket path and host details"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(catalogApi.listCategories()).rejects.toMatchObject({
      message: "Could not connect to the catalog service.",
    });
  });
});
