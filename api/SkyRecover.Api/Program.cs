using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.AI;
using OllamaSharp;
using SkyRecover.Api.Hubs;
using SkyRecover.Api.Services;
using SkyRecover.Core.Interfaces;
using SkyRecover.Core.Interfaces.Repositories;
using SkyRecover.Core.Services;
using SkyRecover.Infrastructure.Data;
using SkyRecover.Infrastructure.Repositories;
using SkyRecover.Infrastructure.Services;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Host=localhost;Port=5432;Database=skyrecover;Username=postgres;Password=postgres";

//builder.Services.AddDbContext<SkyRecoverDbContext>(options =>
//    options.UseNpgsql(connectionString));

builder.Services.AddDbContext<SkyRecoverDbContext>(o => o.UseNpgsql(
    builder.Configuration.GetConnectionString("DefaultConnection"), n => n.UseVector()));


var ollama = new Uri(builder.Configuration["Ollama:Url"] ?? "http://localhost:11434");
var chatModel = builder.Configuration["Ollama:ChatModel"] ?? "llama3.2:1b";
var embeddingModel = builder.Configuration["Ollama:EmbeddingModel"] ?? "nomic-embed-text";

builder.Services.AddSingleton<IEmbeddingGenerator<string, Embedding<float>>>(
    new OllamaApiClient(ollama, embeddingModel));
builder.Services.AddSingleton<IChatClient>(_ => new OllamaApiClient(
    new HttpClient { BaseAddress = ollama, Timeout = TimeSpan.FromMinutes(10) },
    chatModel));



// Repositories
builder.Services.AddScoped<IFlightRepository, FlightRepository>();
builder.Services.AddScoped<IProposalRepository, ProposalRepository>();
builder.Services.AddScoped<IPolicyRepository, PolicyRepository>();
builder.Services.AddScoped<IAuditLogRepository, AuditLogRepository>();

// Application Services
builder.Services.AddScoped<IFlightService, FlightService>();
builder.Services.AddScoped<IProposalService, ProposalService>();
builder.Services.AddScoped<IPolicyService, PolicyService>();
builder.Services.AddScoped<IDemoService, DemoService>();

// Domain & Extension Points
builder.Services.AddScoped<RecoveryPlanner>();
builder.Services.AddScoped<IPolicySearch, KeywordPolicySearch>();
builder.Services.AddScoped<IProposalExplainer, TemplateProposalExplainer>();

builder.Services.AddScoped<PolicyIndexer>();
builder.Services.AddScoped<IPolicySearch, VectorPolicySearch>();
// builder.Services.AddScoped<TemplateProposalExplainer>();
builder.Services.AddScoped<IProposalExplainer, AiProposalExplainer>();

builder.Services.AddProblemDetails();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AngularDev", policy =>
    {
        policy.WithOrigins("http://localhost:4200")
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

builder.Services.AddSignalR()
    .AddJsonProtocol(options =>
    {
        options.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

builder.Services.AddOpenApi();

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<SkyRecoverDbContext>();
    await db.Database.MigrateAsync();
    await SeedData.EnsureSeededAsync(db);
    if (!await db.ClauseEmbeddings.AnyAsync())
    {
        try
        {
            var indexer = scope.ServiceProvider.GetRequiredService<PolicyIndexer>();
            await indexer.ReindexAsync(CancellationToken.None);
        }
        catch (Exception ex)
        {
            app.Logger.LogWarning(ex, "Could not build policy clause embedding index at startup.");
        }
    }
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "SkyRecover API v1");
        options.RoutePrefix = string.Empty;
    });
}

app.UseCors("AngularDev");
app.UseAuthorization();
app.MapControllers();
app.MapHub<RecoveryHub>("/hubs/recovery");

app.MapPost("/api/admin/reindex", async (PolicyIndexer i, CancellationToken ct) =>
    Results.Ok(new { indexed = await i.ReindexAsync(ct) }));

app.MapGet("/api/search", async (string q, IPolicySearch s, CancellationToken ct) =>
    (await s.SearchAsync(q, 5, ct)).Select(c => new { c.Code, c.Title }));

app.MapPost("/api/proposals/{id:int}/explain", async (int id, SkyRecoverDbContext db,
    IPolicySearch search, IProposalExplainer explainer, CancellationToken ct) =>
{
    var p = await db.RecoveryProposals
        .Include(p => p.Disruption!)
            .ThenInclude(d => d.Flight!)
        .Include(p => p.Booking!)
            .ThenInclude(b => b.Passenger!)
        .Include(p => p.NewFlight)
        .FirstOrDefaultAsync(p => p.Id == id, ct);
    if (p is null) return Results.NotFound();

    var clauses = await search.SearchAsync(
        $"Cancelled flight rebooking priority. Hotel: {p.HotelProvided}. Meal: {p.MealProvided}. {string.Join(" ", p.Reasons)}",
        5, ct);
    var result = await explainer.ExplainAsync(p, clauses, ct);

    p.Explanation = result.Explanation;
    p.PassengerMessage = result.PassengerMessage;
    await db.SaveChangesAsync(ct);
    return Results.Ok(result);
});

app.Run();
