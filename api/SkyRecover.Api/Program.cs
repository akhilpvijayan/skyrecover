using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using SkyRecover.Api.Hubs;
using SkyRecover.Api.Services;
using SkyRecover.Core.Interfaces;
using SkyRecover.Core.Interfaces.Repositories;
using SkyRecover.Core.Services;
using SkyRecover.Infrastructure.Data;
using SkyRecover.Infrastructure.Repositories;
using SkyRecover.Infrastructure.Services;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Host=localhost;Port=5432;Database=skyrecover;Username=postgres;Password=postgres";

builder.Services.AddDbContext<SkyRecoverDbContext>(options =>
    options.UseNpgsql(connectionString));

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

app.Run();
