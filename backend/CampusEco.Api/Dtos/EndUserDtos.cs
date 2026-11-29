using System.ComponentModel.DataAnnotations;
using CampusEco.Api.Models;

namespace CampusEco.Api.Dtos;

public record EndUserDto(int Id, string Name, string Email, DateTime RegisteredAt)
{
    public static EndUserDto From(EndUser u) => new(
        u.Id,
        u.Name,
        u.Email,
        DateTime.SpecifyKind(u.RegisteredAt, DateTimeKind.Utc));
}

// Sent back after a successful register or sign-in.
public record EndUserAuthResponse(EndUserDto User, string Token);

public class RegisterEndUserRequest
{
    [Required, StringLength(80, MinimumLength = 1)]
    public string Name { get; set; } = "";

    [Required, StringLength(120)]
    [RegularExpression(
        @"^[^\s@]+@mnsu\.edu$",
        ErrorMessage = "Please use your @mnsu.edu email address.")]
    public string Email { get; set; } = "";

    [Required, StringLength(100, MinimumLength = 8,
        ErrorMessage = "Password must be at least 8 characters.")]
    public string Password { get; set; } = "";
}

public class EndUserSignInRequest
{
    [Required, EmailAddress]
    public string Email { get; set; } = "";

    [Required]
    public string Password { get; set; } = "";
}
