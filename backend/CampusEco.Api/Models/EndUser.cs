namespace CampusEco.Api.Models;

// A student or staff member who receives packages (the End-User tracking portal).
public class EndUser
{
    public int Id { get; set; }

    public string Name { get; set; } = "";

    // Lower case. Packages are matched to this person by Package.RecipientEmail.
    public string Email { get; set; } = "";

    // PBKDF2 hash. Never store the plain password.
    public string PasswordHash { get; set; } = "";

    // Always stored in UTC.
    public DateTime RegisteredAt { get; set; }
}
