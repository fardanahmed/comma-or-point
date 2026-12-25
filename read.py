"""Reads lists of amounts (JSON on stdin) in the ways people use in Python."""
import io
import json
import sys

import pandas as pd
import polars as pl
from babel.numbers import parse_decimal
from price_parser import Price


def each(read):
    """Every amount by itself. None when the reader refuses it."""
    def one(text):
        try:
            return float(read(text))
        except (ValueError, TypeError):  # babel's NumberFormatError is a ValueError
            return None
    return lambda column: [one(text) for text in column]


def csv(column):
    return io.StringIO("amount\n" + "\n".join(f'"{text}"' for text in column))


def numbers(values):
    """A column that stayed text is a refusal: the reader has not taken it for numbers."""
    return [float(v) if isinstance(v, (int, float)) and v == v else None for v in values]


def pandas(**options):
    return lambda column: numbers(pd.read_csv(csv(column), **options)["amount"].tolist())


def polars(**options):
    return lambda column: numbers(pl.read_csv(csv(column).getvalue().encode(), **options)["amount"].to_list())


READERS = {
    "Python float(text)": each(float),
    "Python float(text.replace(',', ''))": each(lambda text: float(text.replace(",", ""))),
    "Python float(text.replace(',', '.'))": each(lambda text: float(text.replace(",", "."))),
    "Python float(text.replace('.', '').replace(',', '.'))": each(lambda text: float(text.replace(".", "").replace(",", "."))),
    "Babel parse_decimal, en_US": each(lambda text: parse_decimal(text, locale="en_US")),
    "Babel parse_decimal, en_US, strict": each(lambda text: parse_decimal(text, locale="en_US", strict=True)),
    "Babel parse_decimal, de_DE": each(lambda text: parse_decimal(text, locale="de_DE")),
    "Babel parse_decimal, de_DE, strict": each(lambda text: parse_decimal(text, locale="de_DE", strict=True)),
    "price-parser": each(lambda text: Price.fromstring(text).amount),
    "price-parser, decimal_separator=','": each(lambda text: Price.fromstring(text, decimal_separator=",").amount),
    "pandas read_csv": pandas(),
    "pandas read_csv, thousands=','": pandas(thousands=","),
    "pandas read_csv, decimal=',', thousands='.'": pandas(decimal=",", thousands="."),
    "polars read_csv": polars(),
    "polars read_csv, decimal_comma=True": polars(decimal_comma=True, separator=";"),
}

if __name__ == "__main__":
    json.dump([{name: read(column) for name, read in READERS.items()} for column in json.load(sys.stdin)], sys.stdout)
