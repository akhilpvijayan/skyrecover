namespace SkyRecover.Api.Services;

public record ServiceError(string Title, string Detail, int StatusCode);

public record ServiceResult<T>(T? Value, ServiceError? Error)
{
    public bool IsSuccess => Error is null;

    public static ServiceResult<T> Ok(T value) => new(value, null);
    public static ServiceResult<T> NotFound(string title, string detail) => new(default, new(title, detail, StatusCodes.Status404NotFound));
    public static ServiceResult<T> Conflict(string title, string detail) => new(default, new(title, detail, StatusCodes.Status409Conflict));
}
