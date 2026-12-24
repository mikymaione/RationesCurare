namespace RationesCurare.Models;

public record CashFlow
(
    int? Year,
    int? Month,
    double Balance,
    double Difference
)
{
    public decimal BalanceDecimal =>
        Convert.ToDecimal(Balance);

    public decimal DifferenceDecimal =>
        Convert.ToDecimal(Difference);
};