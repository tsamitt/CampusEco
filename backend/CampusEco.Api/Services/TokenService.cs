using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.WebUtilities;

namespace CampusEco.Api.Services;

// Creates and checks the sign-in token the React app sends in the Authorization header.
// Token format: <base64url "userId:expiryUnixSeconds">.<base64url HMAC-SHA256 of that text>
// Nobody can change the user id without the server secret, so a signed-in person
// cannot ask for somebody else's packages. No extra NuGet package is needed.
public class TokenService
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromDays(7);
    private readonly byte[] _key;

    public TokenService(IConfiguration config)
    {
        // Set Auth:TokenSecret in appsettings.json (any long random text) for a real deployment.
        var secret = config["Auth:TokenSecret"] ?? "campuseco-dev-secret-change-me-before-deploying";
        _key = Encoding.UTF8.GetBytes(secret);
    }

    public string Create(int userId)
    {
        var expires = DateTimeOffset.UtcNow.Add(Lifetime).ToUnixTimeSeconds();
        var payload = Encoding.UTF8.GetBytes(userId + ":" + expires);
        var signature = HMACSHA256.HashData(_key, payload);
        return Base64UrlTextEncoder.Encode(payload) + "." + Base64UrlTextEncoder.Encode(signature);
    }

    // Returns the user id inside a valid, unexpired token; otherwise null.
    public int? Validate(string? token)
    {
        if (string.IsNullOrWhiteSpace(token)) return null;

        var parts = token.Split('.');
        if (parts.Length != 2) return null;

        try
        {
            var payload = Base64UrlTextEncoder.Decode(parts[0]);
            var signature = Base64UrlTextEncoder.Decode(parts[1]);
            var expected = HMACSHA256.HashData(_key, payload);
            if (!CryptographicOperations.FixedTimeEquals(signature, expected)) return null;

            var fields = Encoding.UTF8.GetString(payload).Split(':');
            if (fields.Length != 2) return null;
            if (!int.TryParse(fields[0], out var userId)) return null;
            if (!long.TryParse(fields[1], out var expires)) return null;
            if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() > expires) return null;

            return userId;
        }
        catch (FormatException)
        {
            return null;
        }
    }

    // Reads "Authorization: Bearer <token>" from a request.
    public int? UserIdFrom(HttpRequest request)
    {
        var header = request.Headers.Authorization.ToString();
        const string prefix = "Bearer ";
        if (!header.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) return null;
        return Validate(header.Substring(prefix.Length).Trim());
    }
}
