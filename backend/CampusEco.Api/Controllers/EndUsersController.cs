using CampusEco.Api.Data;
using CampusEco.Api.Dtos;
using CampusEco.Api.Models;
using CampusEco.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CampusEco.Api.Controllers;

[ApiController]
[Route("api/endusers")]
public class EndUsersController : ControllerBase
{
    private readonly CampusEcoContext _db;
    private readonly TokenService _tokens;

    public EndUsersController(CampusEcoContext db, TokenService tokens)
    {
        _db = db;
        _tokens = tokens;
    }

    // POST /api/endusers
    // Create an account for someone who receives packages.
    [HttpPost]
    public async Task<ActionResult<EndUserAuthResponse>> Register(RegisterEndUserRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();

        if (await _db.EndUsers.AnyAsync(u => u.Email == email))
        {
            return Conflict(new { error = "An account with that email already exists." });
        }

        var user = new EndUser
        {
            Name = request.Name.Trim(),
            Email = email,
            PasswordHash = PasswordHasher.Hash(request.Password),
            RegisteredAt = DateTime.UtcNow
        };

        _db.EndUsers.Add(user);
        await _db.SaveChangesAsync();

        return new EndUserAuthResponse(EndUserDto.From(user), _tokens.Create(user.Id));
    }

    // POST /api/endusers/signin
    [HttpPost("signin")]
    public async Task<ActionResult<EndUserAuthResponse>> SignIn(EndUserSignInRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var user = await _db.EndUsers.FirstOrDefaultAsync(u => u.Email == email);

        if (user is null || !PasswordHasher.Verify(request.Password, user.PasswordHash))
        {
            return Unauthorized(new { error = "Email or password is incorrect." });
        }

        return new EndUserAuthResponse(EndUserDto.From(user), _tokens.Create(user.Id));
    }

    // GET /api/endusers/me
    // Checks the token and returns the signed-in person.
    [HttpGet("me")]
    public async Task<ActionResult<EndUserDto>> Me()
    {
        var userId = _tokens.UserIdFrom(Request);
        if (userId is null) return Unauthorized(new { error = "Please sign in." });

        var user = await _db.EndUsers.FindAsync(userId.Value);
        if (user is null) return Unauthorized(new { error = "Please sign in." });

        return EndUserDto.From(user);
    }
}
