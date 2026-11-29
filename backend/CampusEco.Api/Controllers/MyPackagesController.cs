using CampusEco.Api.Data;
using CampusEco.Api.Dtos;
using CampusEco.Api.Models;
using CampusEco.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CampusEco.Api.Controllers;

// What the End-User portal calls. Every request needs a valid sign-in token,
// and the person only ever gets packages addressed to their own email.
[ApiController]
[Route("api/my/packages")]
public class MyPackagesController : ControllerBase
{
    private readonly CampusEcoContext _db;
    private readonly TokenService _tokens;

    public MyPackagesController(CampusEcoContext db, TokenService tokens)
    {
        _db = db;
        _tokens = tokens;
    }

    private async Task<EndUser?> CurrentUser()
    {
        var userId = _tokens.UserIdFrom(Request);
        return userId is null ? null : await _db.EndUsers.FindAsync(userId.Value);
    }

    private IQueryable<Package> MinePlusDetails(string email) =>
        _db.Packages
            .Include(p => p.Building)
            .Include(p => p.Cart)
            .Include(p => p.History)
            .Where(p => p.RecipientEmail == email);

    // GET /api/my/packages
    [HttpGet]
    public async Task<ActionResult<List<PackageDto>>> GetMine()
    {
        var user = await CurrentUser();
        if (user is null) return Unauthorized(new { error = "Please sign in." });

        var packages = await MinePlusDetails(user.Email).OrderBy(p => p.Barcode).ToListAsync();
        return packages.Select(PackageDto.From).ToList();
    }

    // GET /api/my/packages/3141-5926-5358
    // A package addressed to someone else looks exactly like a package that does not exist.
    [HttpGet("{barcode}")]
    public async Task<ActionResult<PackageDto>> GetOne(string barcode)
    {
        var user = await CurrentUser();
        if (user is null) return Unauthorized(new { error = "Please sign in." });

        var pkg = await MinePlusDetails(user.Email).FirstOrDefaultAsync(p => p.Barcode == barcode);
        if (pkg is null) return NotFound(new { error = "No such package" });

        return PackageDto.From(pkg);
    }

    // PATCH /api/my/packages/3141-5926-5358/status   (used by the demo controls on the detail page)
    [HttpPatch("{barcode}/status")]
    public async Task<ActionResult<PackageDto>> UpdateStatus(string barcode, UpdateStatusRequest request)
    {
        var user = await CurrentUser();
        if (user is null) return Unauthorized(new { error = "Please sign in." });

        var pkg = await MinePlusDetails(user.Email).FirstOrDefaultAsync(p => p.Barcode == barcode);
        if (pkg is null) return NotFound(new { error = "No such package" });

        if (pkg.Status is PackageStatus.Delivered or PackageStatus.Cancelled)
            return Conflict(new { error = "A " + pkg.Status + " package cannot change status" });

        var newStatus = request.Status!.Value;
        pkg.Status = newStatus;
        pkg.History.Add(new PackageHistory
        {
            Status = newStatus,
            Timestamp = DateTime.UtcNow,
            Location = request.Location,
            Description = request.Description
        });

        await _db.SaveChangesAsync();
        return PackageDto.From(pkg);
    }
}
